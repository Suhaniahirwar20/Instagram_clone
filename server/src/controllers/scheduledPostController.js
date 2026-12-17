import mongoose from "mongoose";
import User from "../models/userModel.js";
import ScheduledPost from "../models/scheduledPostModel.js";
import Subscription from "../models/SubscriptionModel.js";
import {
  ensureUserSubscription,
  reconcileSubscriptionValidity,
} from "../services/subscriptionService.js";
import { getPlanConfig } from "../config/plans.js";

const MAX_ACTIVE_SCHEDULED_POSTS = 2;

const normalizeHashtags = (hashtags, caption = "") => {
  const fromArray = Array.isArray(hashtags)
    ? hashtags.map((h) => String(h).trim().replace(/^#/, "")).filter(Boolean)
    : [];
  const fromCaption = (caption.match(/#([a-zA-Z0-9_]+)/g) || []).map((h) =>
    h.slice(1),
  );
  return [...new Set([...fromArray, ...fromCaption])];
};

const resolveTaggedUserIds = async (rawTags = []) => {
  if (!Array.isArray(rawTags) || rawTags.length === 0) return [];
  const objectIds = rawTags.filter((v) => mongoose.isValidObjectId(v));
  const usernames = rawTags
    .filter((v) => !mongoose.isValidObjectId(v))
    .map((u) => String(u).trim().replace(/^@/, "").toLowerCase())
    .filter(Boolean);

  if (usernames.length === 0) return objectIds;
  const users = await User.find({ username: { $in: usernames } })
    .select("_id")
    .lean();
  return [...new Set([...objectIds, ...users.map((u) => String(u._id))])];
};

export const createScheduledPost = async (req, res) => {
  const {
    caption = "",
    location = "",
    media,
    taggedUsers = [],
    visibility = "public",
    scheduledAt,
    hashtags,
  } = req.body;

  if (!Array.isArray(media) || media.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Please upload at least one image or video.",
    });
  }

  const parsedDate = new Date(scheduledAt);
  if (
    !scheduledAt ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getTime() <= Date.now()
  ) {
    return res.status(400).json({
      success: false,
      message: "Scheduled date and time must be strictly in the future.",
    });
  }
  const resolvedTaggedUsers = await resolveTaggedUserIds(taggedUsers);

  await ensureUserSubscription(req.user._id);

  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      const activeCount = await ScheduledPost.countDocuments({
        user: req.user._id,
        status: { $in: ["scheduled", "publishing"] },
      }).session(session);

      if (activeCount >= MAX_ACTIVE_SCHEDULED_POSTS) {
        const err = new Error(
          "You can have a maximum of 2 active scheduled posts at any time.",
        );
        err.status = 400;
        err.code = "MAX_SCHEDULED_POSTS_REACHED";
        throw err;
      }

      const subscription = await Subscription.findOne({
        userId: req.user._id,
      }).session(session);
      const validSub = await reconcileSubscriptionValidity(
        subscription,
        session,
      );

      if (!validSub || !["active", "cancelled"].includes(validSub.status)) {
        const err = new Error("Your subscription is not active.");
        err.status = 403;
        throw err;
      }

      const planConfig = getPlanConfig(validSub.plan) || getPlanConfig("free");
      if (!planConfig.isUnlimited && validSub.plan !== "gold") {
        const limit = validSub.postLimit ?? planConfig.postLimit ?? 1;
        const used =
          validSub.plan === "free"
            ? (validSub.lifetimeFreePostsUsed ?? 0)
            : (validSub.postsUsed ?? 0);

        if (used + activeCount >= limit) {
          const err = new Error(
            `Scheduling this post would exceed your ${planConfig.name} limit of ${limit} posts.`,
          );
          err.status = 403;
          err.code = "POST_LIMIT_REACHED";
          throw err;
        }
      }

      [created] = await ScheduledPost.create(
        [
          {
            user: req.user._id,
            media,
            caption: String(caption),
            hashtags: normalizeHashtags(hashtags, String(caption)),
            location: String(location).trim(),
            taggedUsers: resolvedTaggedUsers,
            visibility: ["public", "followers"].includes(visibility)
              ? visibility
              : "public",
            scheduledAt: parsedDate,
            status: "scheduled",
          },
        ],
        { session },
      );
    });

    return res.status(201).json({
      success: true,
      message: "Post scheduled successfully.",
      data: created,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      code: error.code,
      message: error.message || "Failed to schedule post.",
    });
  } finally {
    await session.endSession();
  }
};

export const getMyScheduledPosts = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (
      req.query.status &&
      ["scheduled", "published", "cancelled", "failed"].includes(
        req.query.status,
      )
    ) {
      filter.status = req.query.status;
    }

    const posts = await ScheduledPost.find(filter)
      .sort({ scheduledAt: 1, createdAt: -1 })
      .lean();

    res.json({ success: true, data: posts });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch scheduled posts." });
  }
};

export const updateScheduledPost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid scheduled post ID." });
    }

    const existing = await ScheduledPost.findOne({
      _id: id,
      user: req.user._id,
    });
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Scheduled post not found." });
    }
    if (existing.status !== "scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only pending scheduled posts can be edited or rescheduled.",
      });
    }

    const updates = {};
    if (req.body.scheduledAt !== undefined) {
      const parsedDate = new Date(req.body.scheduledAt);
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          success: false,
          message: "Scheduled date and time must be strictly in the future.",
        });
      }
      updates.scheduledAt = parsedDate;
    }
    if (req.body.caption !== undefined) {
      updates.caption = String(req.body.caption);
      updates.hashtags = normalizeHashtags(
        req.body.hashtags ?? existing.hashtags,
        updates.caption,
      );
    } else if (req.body.hashtags !== undefined) {
      updates.hashtags = normalizeHashtags(req.body.hashtags, existing.caption);
    }
    if (req.body.location !== undefined) {
      updates.location = String(req.body.location).trim();
    }
    if (
      req.body.taggedUsers !== undefined &&
      Array.isArray(req.body.taggedUsers)
    ) {
      updates.taggedUsers = await resolveTaggedUserIds(req.body.taggedUsers);
    }
    if (
      req.body.visibility &&
      ["public", "followers"].includes(req.body.visibility)
    ) {
      updates.visibility = req.body.visibility;
    }
    if (
      req.body.media &&
      Array.isArray(req.body.media) &&
      req.body.media.length > 0
    ) {
      updates.media = req.body.media;
    }

    const updated = await ScheduledPost.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    ).lean();
    res.json({
      success: true,
      message: "Scheduled post updated.",
      data: updated,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Failed to update scheduled post." });
  }
};

export const cancelScheduledPost = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid scheduled post ID." });
    }

    const updated = await ScheduledPost.findOneAndUpdate(
      { _id: id, user: req.user._id, status: "scheduled" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { new: true },
    ).lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Scheduled post not found or already published/cancelled.",
      });
    }

    res.json({
      success: true,
      message: "Scheduled post cancelled.",
      data: updated,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Failed to cancel scheduled post." });
  }
};
