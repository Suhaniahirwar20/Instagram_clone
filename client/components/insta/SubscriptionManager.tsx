"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import useSubscriptionStore, {
  type PlanId,
  type PlanItem,
} from "@/store/subscriptionStore";
import { getClientISTWindowStatus, loadRazorpayScript } from "@/lib/razorpay";
import { toast } from "@/components/ui/toast";
import {
  AlertTriangle,
  Check,
  Clock,
  CreditCard,
  Crown,
  Infinity as InfinityIcon,
  Loader2,
  Receipt,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export const formatDateIST = (
  dateStr?: string | null,
  locale: string = "en",
) => {
  if (!dateStr) return "—";

  const date = new Date(dateStr);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

interface SubscriptionManagerProps {
  compact?: boolean;
  hideTitle?: boolean;
}

export default function SubscriptionManager({
  compact = false,
  hideTitle = false,
}: SubscriptionManagerProps) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const user = useAuthStore((s: any) => s.user);

  const {
    subscription,
    plans: storePlans,
    loading,
    error,
    initialized,
    fetchSubscription,
    setSubscription,
  } = useSubscriptionStore();

  const [istClock, setIstClock] = useState(() => getClientISTWindowStatus());
  const [processingPlan, setProcessingPlan] = useState<PlanId | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [restrictionBanner, setRestrictionBanner] = useState<string | null>(
    null,
  );
  const [paymentErrorBanner, setPaymentErrorBanner] = useState<string | null>(
    null,
  );
  const [verificationPendingBanner, setVerificationPendingBanner] = useState<
    string | null
  >(null);

  const plans = storePlans;

  const getLocalizedPlanName = (
    planId?: PlanId | string,
    fallback?: string,
  ) => {
    if (!planId) return fallback || t("plan_free_name");
    const key = `plan_${planId}_name`;
    return t.has(key) ? t(key) : fallback || planId;
  };

  const getLocalizedPlanDesc = (plan: PlanItem) => {
    const key = `plan_${plan.id}_desc`;
    return t.has(key) ? t(key) : plan.description;
  };

  const getLocalizedPlanFeature = (
    planId: PlanId,
    index: number,
    fallback: string,
  ) => {
    const key = `plan_${planId}_feat_${index}`;
    return t.has(key) ? t(key) : fallback;
  };

  useEffect(() => {
    void fetchSubscription();
  }, [fetchSubscription]);

  useEffect(() => {
    const timer = setInterval(() => {
      setIstClock(getClientISTWindowStatus());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentPlanId: PlanId | null = subscription?.plan ?? null;
  const isPaidPlan = Boolean(currentPlanId && currentPlanId !== "free");

  const quotaPercentage = useMemo(() => {
    if (!subscription) return 0;
    if (subscription.isUnlimited || subscription.postLimit === null) return 100;
    if (subscription.postLimit <= 0) return 0;
    return Math.min(
      100,
      Math.round((subscription.postsUsed / subscription.postLimit) * 100),
    );
  }, [subscription]);

  const handleSubscribe = async (plan: PlanItem) => {
    if (plan.id === "free" || processingPlan) return;

    setRestrictionBanner(null);
    setPaymentErrorBanner(null);
    setVerificationPendingBanner(null);

    if (!istClock.windowOpen) {
      const msg = t("paymentWindowClosedMsg");
      setRestrictionBanner(msg);
      toast.add({
        type: "error",
        title: t("paymentWindowClosedTitle"),
        description: msg,
      });
      return;
    }

    const localizedPlanName = getLocalizedPlanName(plan.id, plan.name);

    try {
      setProcessingPlan(plan.id);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error(t("razorpaySdkLoadError"));
      }

      const initRes = await axiosInstance.post("/subscription/create-order", {
        planId: plan.id,
      });

      const {
        mode,
        keyId,
        orderId,
        subscriptionId,
        amountInPaise,
        currency,
        prefill,
      } = initRes.data;

      const publicKey = keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!publicKey) {
        throw new Error(t("razorpayKeyMissing"));
      }

      const options: Record<string, any> = {
        key: publicKey,
        name: t("instaiMembership"),
        description: `${localizedPlanName} (₹${plan.priceInInr} ${t("perMonth")})`,
        currency: currency || "INR",
        prefill: {
          name: prefill?.name || user?.fullName || "",
          email: prefill?.email || user?.email || "",
          contact: prefill?.contact || "",
        },
        theme: { color: "#0095f6" },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_subscription_id?: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await axiosInstance.post("/subscription/verify", {
              planId: plan.id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id || orderId,
              razorpay_subscription_id:
                response.razorpay_subscription_id || subscriptionId,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyRes.data?.subscription) {
              setSubscription(verifyRes.data.subscription);
            } else {
              await fetchSubscription();
            }

            toast.add({
              type: "success",
              title: t("planActivatedTitle", { planName: localizedPlanName }),
              description: t("paymentVerifiedEmailed"),
            });
          } catch (verifyErr: any) {
            const pendingMsg = t("paymentVerificationPendingMsg");
            setVerificationPendingBanner(pendingMsg);
            void fetchSubscription();

            toast.add({
              type: "error",
              title: t("paymentVerificationPendingTitle"),
              description: pendingMsg,
            });
          } finally {
            setProcessingPlan(null);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessingPlan(null);
          },
        },
      };

      if (mode === "subscription" && subscriptionId) {
        options.subscription_id = subscriptionId;
      } else {
        options.order_id = orderId;
        options.amount = amountInPaise;
      }

      const RazorpayCtor = (window as any).Razorpay;
      const rzp = new RazorpayCtor(options);

      rzp.on("payment.failed", async (resp: any) => {
        const reason =
          resp?.error?.description ||
          resp?.error?.reason ||
          t("checkoutFailedMsg");
        setPaymentErrorBanner(reason);
        setProcessingPlan(null);

        try {
          const failRes = await axiosInstance.post(
            "/subscription/log-failure",
            {
              planId: plan.id,
              razorpay_order_id: resp?.error?.metadata?.order_id || orderId,
              razorpay_payment_id: resp?.error?.metadata?.payment_id || null,
              razorpay_subscription_id: subscriptionId || null,
              reason,
            },
          );
          if (failRes.data?.subscription) {
            setSubscription(failRes.data.subscription);
          } else {
            await fetchSubscription();
          }
        } catch {
          // Ignore background failure logging errors
        }

        toast.add({
          type: "error",
          title: t("paymentFailedTitle"),
          description: reason,
        });
      });

      rzp.open();
    } catch (error: any) {
      const errData = error.response?.data;
      const errMsg =
        errData?.code === "PAYMENT_WINDOW_CLOSED"
          ? t("paymentWindowClosedMsg")
          : errData?.message || error.message || t("unableToStartCheckout");

      if (errData?.code === "PAYMENT_WINDOW_CLOSED") {
        setRestrictionBanner(errMsg);
      } else {
        setPaymentErrorBanner(errMsg);
      }

      toast.add({
        type: "error",
        title: t("checkoutUnavailableTitle"),
        description: errMsg,
      });
      setProcessingPlan(null);
    }
  };

  const handleCancelSubscription = async () => {
    if (cancelling) return;
    try {
      setCancelling(true);
      const res = await axiosInstance.post("/subscription/cancel", {
        immediate: false,
      });

      if (res.data?.subscription) {
        setSubscription(res.data.subscription);
      } else {
        await fetchSubscription();
      }
      setConfirmCancelOpen(false);

      toast.add({
        type: "success",
        title: t("subscriptionCancelledTitle"),
        description: t("subscriptionCancelledDesc"),
      });
    } catch (error: any) {
      toast.add({
        type: "error",
        title: t("cancellationFailedTitle"),
        description:
          error.response?.data?.message || t("unableToCancelSubscription"),
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6 bg-white text-[#262626] dark:bg-[#0a0a0a] dark:text-[#f5f5f5] rounded-2xl">
      {!hideTitle && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Crown className="text-[#0095F6]" size={24} />
              {t("membershipAndBilling")}
            </h1>
            <p className="text-sm text-ig-muted mt-1">
              {t("membershipSubtitle")}
            </p>
          </div>
        </div>
      )}

      {/* Live IST Payment Window Banner */}
      <div className="rounded-2xl border border-gray-200 bg-[#F8F9FA] p-4 text-[#1C2B33] dark:border-neutral-800 dark:bg-neutral-900 dark:text-ig-text flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              istClock.windowOpen
                ? "bg-[#E7F3FF] text-[#0064E0] dark:bg-[#0064E0]/20 dark:text-[#60A5FA]"
                : "bg-gray-200/70 text-gray-700 dark:bg-neutral-800 dark:text-gray-300"
            }`}
          >
            <Clock size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold">
                {istClock.windowOpen
                  ? t("paymentsOpen")
                  : t("paymentsCurrentlyClosed")}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                  istClock.windowOpen
                    ? "bg-[#E7F3FF] text-[#0064E0] dark:bg-[#0064E0]/25 dark:text-[#60A5FA]"
                    : "bg-gray-200 text-gray-800 dark:bg-neutral-800 dark:text-gray-200"
                }`}
              >
                {t("allowedWindowIst")}
              </span>
            </div>
            <p className="text-xs text-ig-muted mt-1">
              {istClock.windowOpen
                ? t("paymentsOpenDesc")
                : t("paymentsClosedDesc")}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-ig-muted font-medium">
            {t("currentIstTime")}
          </p>
          <p className="text-base font-mono font-bold">{istClock.istTime}</p>
        </div>
      </div>

      {/* Explicit Error / Restriction Alerts */}
      {restrictionBanner && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-red-600 dark:text-red-400">
              {t("transactionRestrictedTitle")}
            </p>
            <p className="text-ig-text mt-0.5">{restrictionBanner}</p>
          </div>
        </div>
      )}

      {paymentErrorBanner && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 flex items-start gap-3">
          <XCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-red-600 dark:text-red-400">
              {t("paymentAlertTitle")}
            </p>
            <p className="text-ig-text mt-0.5">{paymentErrorBanner}</p>
          </div>
        </div>
      )}

      {verificationPendingBanner && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 text-sm">
            <Clock
              size={18}
              className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            />
            <div>
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                {t("paymentVerificationPendingTitle")}
              </p>
              <p className="text-ig-text mt-0.5">{verificationPendingBanner}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchSubscription()}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Current Subscription Summary Card */}
      <div className="rounded-2xl border border-ig-border bg-ig-surface p-5 shadow-sm">
        {loading && !initialized && !subscription ? (
          <div className="flex items-center gap-2 text-sm text-ig-muted py-4">
            <Loader2 size={16} className="animate-spin" />
            <span>{t("loadingMembership")}</span>
          </div>
        ) : !subscription ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
            <p className="text-sm text-red-500">
              {error || t("unableToLoadMembership")}
            </p>
            <button
              type="button"
              onClick={() => void fetchSubscription()}
              className="px-4 py-2 rounded-xl bg-[#0095F6] text-white text-xs font-semibold self-start sm:self-auto"
            >
              {t("retry")}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ig-muted">
                    {t("activeMembership")}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0095f6]/15 text-[#0095f6]">
                    {getLocalizedPlanName(
                      subscription.plan,
                      subscription.planName,
                    )}
                  </span>
                  {subscription.cancelAtPeriodEnd && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-200 text-gray-800 dark:bg-neutral-800 dark:text-gray-200">
                      {t("cancelsAtPeriodEnd")}
                    </span>
                  )}
                </div>

                <p className="text-sm text-ig-muted">
                  {isPaidPlan ? (
                    <>
                      {t("validPeriod")}{" "}
                      <span className="text-ig-text font-medium">
                        {formatDateIST(subscription.planStartDate, locale)} –{" "}
                        {formatDateIST(subscription.planValidUntil, locale)}
                      </span>
                      {subscription.nextRenewalDate &&
                        !subscription.cancelAtPeriodEnd && (
                          <>
                            {" · "}
                            {t("nextRenewal")}{" "}
                            <span className="text-ig-text font-medium">
                              {formatDateIST(
                                subscription.nextRenewalDate,
                                locale,
                              )}
                            </span>
                          </>
                        )}
                    </>
                  ) : (
                    t("freeDefaultMembershipDesc")
                  )}
                </p>
              </div>

              {isPaidPlan && !subscription.cancelAtPeriodEnd && (
                <button
                  type="button"
                  onClick={() => setConfirmCancelOpen(true)}
                  className="px-4 py-2 rounded-xl border border-red-500/40 text-red-600 dark:text-red-400 text-sm font-semibold hover:bg-red-500/10 transition-colors self-start md:self-auto"
                >
                  {t("cancelSubscription")}
                </button>
              )}
            </div>

            {/* Quota Meter */}
            <div className="mt-5 pt-4 border-t border-ig-border">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium text-ig-text">
                  {t("monthlyPostAllowance")}
                </span>
                <span className="font-semibold">
                  {subscription.isUnlimited
                    ? t("usedUnlimited", { used: subscription.postsUsed ?? 0 })
                    : t("postsUsedRatio", {
                        used: subscription.postsUsed ?? 0,
                        limit: subscription.postLimit ?? 1,
                      })}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-ig-hover overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    !subscription.isUnlimited &&
                    (subscription.postsUsed ?? 0) >=
                      (subscription.postLimit ?? 1)
                      ? "bg-red-500"
                      : "bg-[#0095f6]"
                  }`}
                  style={{ width: `${quotaPercentage}%` }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Plan Cards */}
      <div>
        <h2 className="text-lg font-semibold mb-4">{t("chooseYourPlan")}</h2>

        {loading && !initialized ? (
          <p className="text-sm text-ig-muted py-8 text-center">
            {t("loadingPlans")}
          </p>
        ) : error && plans.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <p className="text-sm text-red-500">{error}</p>

            <button
              type="button"
              onClick={() => void fetchSubscription()}
              className="px-4 py-2 rounded-xl bg-[#0095F6] text-white text-sm font-semibold"
            >
              {t("retry")}
            </button>
          </div>
        ) : plans.length === 0 ? (
          <p className="text-sm text-ig-muted py-8 text-center">
            {t("noPlansAvailable")}
          </p>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 ${
              compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {plans.map((plan) => {
              const isActive = currentPlanId === plan.id;
              const isProcessing = processingPlan === plan.id;
              const isGold = plan.id === "gold";
              const localizedName = getLocalizedPlanName(plan.id, plan.name);

              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all text-ig-text ${
  isActive
    ? "border-[#0095F6] ring-2 ring-[#0095F6]/20 bg-ig-surface"
    : "border-ig-border bg-ig-surface"
}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-base font-bold">{localizedName}</h3>
                      {isActive ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0095F6] text-white">
                          {t("activeBadge")}
                        </span>
                      ) : isGold ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gradient-to-r from-[#FF0069] via-[#D300C5] to-[#7638FA] text-white">
                          {t("bestValueBadge")}
                        </span>
                      ) : null}
                    </div>

                    <div className="mb-3">
                      <span className="text-2xl font-extrabold">
                        ₹{plan.priceInInr}
                      </span>
                      <span className="text-xs text-ig-muted">
                        {" "}
                        {t("perMonth")}
                      </span>
                    </div>

                    <div className="mb-4 px-3 py-2 rounded-xl bg-ig-hover flex items-center gap-2 text-xs font-semibold">
                      {plan.isUnlimited ? (
                        <>
                          <InfinityIcon
                            size={16}
                            className="text-[#D300C5] shrink-0"
                          />
                          <span>{t("unlimitedPosts")}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck
                            size={16}
                            className="text-[#0095F6] shrink-0"
                          />
                          <span>
                            {t("upToPosts", { count: plan.postLimit ?? 1 })}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-ig-muted mb-4">
                      {getLocalizedPlanDesc(plan)}
                    </p>

                    <ul className="space-y-2 mb-6">
                      {plan.features.map((feat, idx) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2 text-xs text-ig-text"
                        >
                          <Check
                            size={14}
                            className="text-emerald-500 shrink-0 mt-0.5"
                          />
                          <span>
                            {getLocalizedPlanFeature(plan.id, idx, feat)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {plan.id === "free" ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-ig-hover text-ig-muted cursor-default"
                    >
                      {isActive ? t("currentPlan") : t("defaultPlan")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        !subscription ||
                        (isActive && !subscription.cancelAtPeriodEnd) ||
                        Boolean(processingPlan)
                      }
                      onClick={() => void handleSubscribe(plan)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                        !subscription ||
                        (isActive && !subscription.cancelAtPeriodEnd)
                          ? "bg-ig-hover text-ig-muted cursor-not-allowed"
                          : !istClock.windowOpen
                            ? "bg-gray-100 text-[#1C2B33] border border-gray-200 hover:bg-gray-200 dark:bg-neutral-800 dark:text-gray-200 dark:border-neutral-700"
                            : "bg-[#0095F6] hover:bg-[#0064E0] text-white"
                      }`}
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          {t("processing")}
                        </>
                      ) : isActive && !subscription?.cancelAtPeriodEnd ? (
                        t("currentPlan")
                      ) : !currentPlanId || currentPlanId === "free" ? (
                        <>
                          <CreditCard size={14} />
                          {t("subscribe")}
                        </>
                      ) : (
                        <>
                          <CreditCard size={14} />
                          {t("upgradeToPlan", { plan: localizedName })}
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subscription & Invoice History */}
      <div className="rounded-2xl border border-ig-border bg-ig-surface p-5">
        <div className="flex items-center gap-2 mb-4">
          <Receipt size={18} className="text-[#0095f6]" />
          <h2 className="text-lg font-semibold">
            {t("subscriptionInvoiceHistory")}
          </h2>
        </div>

        {loading && !subscription ? (
          <p className="text-sm text-ig-muted py-6 text-center">
            {t("loadingBillingHistory")}
          </p>
        ) : !subscription?.invoices?.length ? (
          <p className="text-sm text-ig-muted py-6 text-center">
            {t("noInvoicesYet")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-ig-border text-xs text-ig-muted uppercase">
                  <th className="py-2.5 pr-4 font-medium">
                    {t("invoiceIdHeader")}
                  </th>
                  <th className="py-2.5 pr-4 font-medium">{t("planHeader")}</th>
                  <th className="py-2.5 pr-4 font-medium">
                    {t("amountHeader")}
                  </th>
                  <th className="py-2.5 pr-4 font-medium">
                    {t("validityHeader")}
                  </th>
                  <th className="py-2.5 pr-4 font-medium">
                    {t("issuedHeader")}
                  </th>
                  <th className="py-2.5 font-medium">{t("statusHeader")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ig-border">
                {subscription.invoices.map((inv) => (
                  <tr key={inv.invoiceId} className="text-xs sm:text-sm">
                    <td className="py-3 pr-4 font-mono text-xs">
                      <div>{inv.invoiceId}</div>
                      {inv.transactionId && (
                        <div className="text-[11px] text-ig-muted">
                          {t("txnPrefix")} {inv.transactionId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-medium">
                      {getLocalizedPlanName(inv.plan, inv.planName)}
                    </td>
                    <td className="py-3 pr-4 font-semibold">
                      ₹{inv.amountPaid}
                    </td>
                    <td className="py-3 pr-4 text-ig-muted text-xs">
                      {inv.planStartDate && inv.planValidUntil
                        ? `${formatDateIST(inv.planStartDate, locale)} – ${formatDateIST(inv.planValidUntil, locale)}`
                        : "—"}
                    </td>
                    <td className="py-3 pr-4 text-ig-muted text-xs">
                      {formatDateIST(inv.issuedAt, locale)}
                    </td>
                    <td className="py-3">
                      {inv.status === "success" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          {t("success")}
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/15 text-red-600 dark:text-red-400">
                            {t("failed")}
                          </span>
                          {inv.failureReason && (
                            <p className="text-[11px] text-red-500 mt-0.5 max-w-[200px]">
                              {inv.failureReason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cancel Subscription Confirmation Modal */}
      {confirmCancelOpen && (
        <div
          className="fixed inset-0 z-[180] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setConfirmCancelOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-ig-border bg-ig-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">
              {t("cancelSubscriptionQuestion")}
            </h3>
            <p className="text-sm text-ig-muted mt-2 leading-relaxed">
              {t("cancelSubscriptionConfirmDesc", {
                planName: getLocalizedPlanName(
                  subscription?.plan,
                  subscription?.planName,
                ),
                validUntil: formatDateIST(subscription?.planValidUntil, locale),
              })}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!cancelling) setConfirmCancelOpen(false);
                }}
                className="px-4 py-2 rounded-xl border border-ig-border text-sm font-semibold hover:bg-ig-hover transition-colors"
              >
                {t("keepPlan")}
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleCancelSubscription()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
              >
                {cancelling ? t("cancelling") : t("confirmCancellation")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
