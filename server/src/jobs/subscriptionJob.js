import cron from "node-cron";
import Subscription from "../models/SubscriptionModel.js";
import User from "../models/userModel.js";
import { getPlanConfig } from "../config/plans.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";

let isProcessing = false;
let subscriptionTask = null;

export const backfillExistingUsersToFreePlan = async () => {
  try {
    const existingSubUserIds = await Subscription.distinct("userId");
    const usersWithoutSub = await User.find({
      _id: { $nin: existingSubUserIds },
    })
      .select("_id")
      .lean();

    for (const user of usersWithoutSub) {
      await ensureUserSubscription(user._id);
    }

    if (usersWithoutSub.length > 0) {
      console.log(
        `Assigned Free Plan by default to ${usersWithoutSub.length} existing user(s).`,
      );
    }
  } catch (error) {
    console.error("Subscription backfill error:", error.message);
  }
};

export const expirePaidSubscriptions = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const now = new Date();
    const freePlan = getPlanConfig("free");

    const result = await Subscription.updateMany(
      {
        plan: { $ne: "free" },
        planValidUntil: { $lte: now },
      },
      [
        {
          $set: {
            plan: "free",
            status: "active",
            postLimit: freePlan.postLimit,
            postsUsed: { $ifNull: ["$lifetimeFreePostsUsed", 0] },
            planStartDate: now,
            planValidUntil: null,
            nextRenewalDate: null,
            cancelAtPeriodEnd: false,
            razorpaySubscriptionId: null,
          },
        },
      ],
      { updatePipeline: true },
    );

    if (result.modifiedCount > 0) {
      console.log(
        `Reverted ${result.modifiedCount} expired/cancelled subscription(s) to Free Plan.`,
      );
    }
  } catch (error) {
    console.error("Subscription expiration job error:", error.message);
  } finally {
    isProcessing = false;
  }
};

const startSubscriptionJob = async () => {
  await backfillExistingUsersToFreePlan();
  await expirePaidSubscriptions();

  if (subscriptionTask) return;

  // Check every 15 minutes for expired/cancelled paid plans
  subscriptionTask = cron.schedule("*/15 * * * *", expirePaidSubscriptions);
  console.log("Subscription lifecycle job started.");
};

export default startSubscriptionJob;
