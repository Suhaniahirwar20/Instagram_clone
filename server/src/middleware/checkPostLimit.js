import ScheduledPost from "../models/scheduledPostModel.js";
import { getPlanConfig } from "../config/plans.js";
import {
  ensureUserSubscription,
  reconcileSubscriptionValidity,
} from "../services/subscriptionService.js";

export const validatePostAllowance = async (req, res, next) => {
  try {
    let subscription = await ensureUserSubscription(req.user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    const planConfig = getPlanConfig(subscription.plan) || getPlanConfig("free");
    const isCancelledExpired =
      subscription.status === "cancelled" &&
      subscription.planValidUntil &&
      new Date() > new Date(subscription.planValidUntil);

    if (subscription.status === "expired" || isCancelledExpired) {
      subscription = await reconcileSubscriptionValidity(subscription);
    }

    if (subscription.status !== "active" && subscription.status !== "cancelled") {
      return res.status(403).json({
        success: false,
        code: "SUBSCRIPTION_INACTIVE",
        message:
          "Your subscription is not active. Please renew or switch to the Free Plan.",
        plan: subscription.plan,
      });
    }

    // Gold Plan bypasses post-limit validation
    if (planConfig.id === "gold" || planConfig.isUnlimited) {
      req.subscription = subscription;
      return next();
    }

    const effectiveLimit =
      subscription.postLimit !== null && subscription.postLimit !== undefined
        ? subscription.postLimit
        : planConfig.postLimit;

        const activeScheduledCount = await ScheduledPost.countDocuments({
  user: req.user._id,
  status: { $in: ["scheduled", "publishing"] },
});

const effectiveUsed =
  (planConfig.id === "free"
    ? (subscription.lifetimeFreePostsUsed ?? 0)
    : (subscription.postsUsed ?? 0)) + activeScheduledCount;

    if (effectiveUsed >= effectiveLimit) {
      return res.status(403).json({
        success: false,
        code: "POST_LIMIT_REACHED",
        message:
          planConfig.id === "free"
            ? "You have used your 1 lifetime Free Plan post. Upgrade your plan to publish more posts."
            : `You have reached the ${effectiveLimit}-post limit for your ${planConfig.name}. Upgrade your plan to publish more posts.`,
        plan: planConfig.id,
        planName: planConfig.name,
        postsUsed: effectiveUsed,
        postLimit: effectiveLimit,
      });
    }

    req.subscription = subscription;
    next();
  } catch (error) {
    console.error("Post limit validation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to validate post allowance.",
    });
  }
};

export default validatePostAllowance;
