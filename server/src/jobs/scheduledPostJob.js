import cron from "node-cron";
import mongoose from "mongoose";
import ScheduledPost from "../models/scheduledPostModel.js";
import Post from "../models/postModel.js";
import User from "../models/userModel.js";
import Subscription from "../models/SubscriptionModel.js";
import {
  ensureUserSubscription,
  reconcileSubscriptionValidity,
} from "../services/subscriptionService.js";
import { sendScheduledPostPublishedEmail } from "../services/emailService.js";

let isProcessing = false;
let schedulerTask = null;

const RETRY_DELAYS_MS = [60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000];

const publishSingleScheduledPost = async (scheduledId) => {
  const claimed = await ScheduledPost.findOneAndUpdate(
    { _id: scheduledId, status: "scheduled" },
    { $set: { status: "publishing" } },
    { new: true },
  );
  if (!claimed) return;

  await ensureUserSubscription(claimed.user);

  const session = await mongoose.startSession();
  let publishedPost = null;
  const publishedAt = new Date();

  try {
    await session.withTransaction(async () => {
      const subscription = await Subscription.findOne({
        userId: claimed.user,
      }).session(session);
      const validSub = await reconcileSubscriptionValidity(
        subscription,
        session,
      );

      if (!validSub || !["active", "cancelled"].includes(validSub.status)) {
        throw new Error("Subscription is not active");
      }

      const isFreePlan = validSub.plan === "free";
      const updatedSub = await Subscription.findOneAndUpdate(
        {
          _id: validSub._id,
          userId: claimed.user,
          status: { $in: ["active", "cancelled"] },
          $or: [
            { plan: "gold" },
            {
              plan: "free",
              postLimit: { $type: "number" },
              $expr: {
                $lt: [{ $ifNull: ["$lifetimeFreePostsUsed", 0] }, "$postLimit"],
              },
            },
            {
              plan: { $in: ["bronze", "silver"] },
              postLimit: { $type: "number" },
              $expr: { $lt: ["$postsUsed", "$postLimit"] },
            },
          ],
        },
        {
          $inc: isFreePlan
            ? { postsUsed: 1, lifetimeFreePostsUsed: 1 }
            : { postsUsed: 1 },
        },
        { new: true, session },
      );

      if (!updatedSub) {
        throw new Error("Subscription post limit reached");
      }

      [publishedPost] = await Post.create(
        [
          {
            user: claimed.user,
            media: claimed.media,
            caption: claimed.caption,
            hashtags: claimed.hashtags || [],
            location: claimed.location,
            taggedUsers: claimed.taggedUsers,
            visibility: claimed.visibility,
          },
        ],
        { session },
      );

      await User.findByIdAndUpdate(
        claimed.user,
        { $inc: { PostCount: 1 } },
        { session },
      );

      await ScheduledPost.findByIdAndUpdate(
        claimed._id,
        {
          $set: {
            status: "published",
            publishedPostId: publishedPost._id,
            publishedAt,
            lastError: "",
          },
        },
        { session },
      );
    });

    // Send email notification outside transaction so email failure does not roll back publication
    if (!claimed.notificationSent) {
      try {
        const owner = await User.findById(claimed.user)
          .select("email username")
          .lean();
        if (owner?.email) {
          await sendScheduledPostPublishedEmail(owner.email, {
            username: owner.username,
            caption: claimed.caption,
            publishedAt,
          });
          await ScheduledPost.findByIdAndUpdate(claimed._id, {
            $set: { notificationSent: true, notificationError: "" },
          });
        }
      } catch (emailErr) {
        await ScheduledPost.findByIdAndUpdate(claimed._id, {
          $set: { notificationError: emailErr.message },
        });
      }
    }
  } catch (error) {
    const nextRetryCount = (claimed.retryCount || 0) + 1;
    const exhausted = nextRetryCount >= (claimed.maxRetries || 3);
    const delayMs =
      RETRY_DELAYS_MS[Math.min(nextRetryCount - 1, RETRY_DELAYS_MS.length - 1)];

    await ScheduledPost.findByIdAndUpdate(claimed._id, {
      $set: {
        status: exhausted ? "failed" : "scheduled",
        retryCount: nextRetryCount,
        nextRetryAt: exhausted ? null : new Date(Date.now() + delayMs),
        lastError: error.message || "Unknown publishing error",
      },
      $push: {
        failureHistory: {
          attempt: nextRetryCount,
          error: error.message || "Unknown publishing error",
          failedAt: new Date(),
        },
      },
    });
  } finally {
    await session.endSession();
  }
};

export const processDueScheduledPosts = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const now = new Date();
    const staleThreshold = new Date(now.getTime() - 5 * 60 * 1000);

    await ScheduledPost.updateMany(
      {
        status: "publishing",
        updatedAt: { $lte: staleThreshold },
      },
      {
        $set: { status: "scheduled" },
      },
    );

    const duePosts = await ScheduledPost.find({
      status: "scheduled",
      scheduledAt: { $lte: now },
      $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }],
    })
      .select("_id")
      .limit(20)
      .lean();

    for (const item of duePosts) {
      await publishSingleScheduledPost(item._id);
    }
  } catch (error) {
    console.error("Scheduled post job error:", error.message);
  } finally {
    isProcessing = false;
  }
};

const startScheduledPostJob = () => {
  if (schedulerTask) return;
  // Recover any due posts immediately on startup, then poll every minute
  processDueScheduledPosts();
  schedulerTask = cron.schedule("* * * * *", processDueScheduledPosts);
  console.log("Scheduled post job started.");
};

export default startScheduledPostJob;
