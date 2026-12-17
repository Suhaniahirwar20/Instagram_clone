import mongoose from "mongoose";
import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Like from "../models/likeModel.js";
import Subscription from "../models/SubscriptionModel.js";
import {
  serializeSubscription,
  ensureUserSubscription,
  reconcileSubscriptionValidity,
} from "../services/subscriptionService.js";
import ScheduledPost from "../models/scheduledPostModel.js";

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

export const createPost = async (req, res) => {
  let session;

  try {
    session = await mongoose.startSession();
    const { caption, location, media, taggedUsers, visibility } = req.body;

    await ensureUserSubscription(req.user._id);

    if (!Array.isArray(media) || media.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one image or video",
      });
    }

    const resolvedTaggedUsers = await resolveTaggedUserIds(taggedUsers);

    let post;
    let updatedSubscription;

    await session.withTransaction(async () => {
      const subscription = await Subscription.findOne({
        userId: req.user._id,
      }).session(session);

      const validSubscription = await reconcileSubscriptionValidity(
        subscription,
        session,
      );

      // Check this BEFORE accessing validSubscription._id or validSubscription.plan
      if (!validSubscription) {
        throw new Error("SUBSCRIPTION_NOT_FOUND");
      }

      const activeScheduledCount = await ScheduledPost.countDocuments({
        user: req.user._id,
        status: { $in: ["scheduled", "publishing"] },
      }).session(session);

      const isFreePlan = validSubscription.plan === "free";
      updatedSubscription = await Subscription.findOneAndUpdate(
        {
          _id: validSubscription._id,
          userId: req.user._id,
          status: { $in: ["active", "cancelled"] },
          $or: [
            { plan: "gold" },
            {
              plan: "free",
              postLimit: { $type: "number" },
              $expr: {
                $lt: [
                  {
                    $add: [
                      { $ifNull: ["$lifetimeFreePostsUsed", 0] },
                      activeScheduledCount,
                    ],
                  },
                  "$postLimit",
                ],
              },
            },
            {
              plan: { $in: ["bronze", "silver"] },
              postLimit: { $type: "number" },
              $expr: {
                $lt: [
                  { $add: ["$postsUsed", activeScheduledCount] },
                  "$postLimit",
                ],
              },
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

      if (!updatedSubscription) {
        const error = new Error("POST_LIMIT_REACHED");
        error.code = "POST_LIMIT_REACHED";
        throw error;
      }

      [post] = await Post.create(
        [
          {
            user: req.user._id,
            caption,
            location,
            media,
            taggedUsers: resolvedTaggedUsers,
            visibility,
          },
        ],
        { session },
      );

      await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { PostCount: 1 } },
        { session },
      );
    });

    return res.status(201).json({
      success: true,
      message: "Post Created Successfully",
      post,
      subscription: serializeSubscription(updatedSubscription),
    });
  } catch (error) {
    if (error.code === "POST_LIMIT_REACHED") {
      return res.status(403).json({
        success: false,
        code: "POST_LIMIT_REACHED",
        message:
          "You have reached your post limit for the current plan. Please upgrade to publish more posts.",
      });
    }

    console.error("Create post error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create post",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

export const getPosts = async (req, res) => {
  try {
    const posts = await Post.find({ isDeleted: false })
      .sort({ createdAt: -1 })
      .populate("user", "username fullName profilePicture")
      .lean();

    const postIds = posts.map((p) => p._id);
    const allLikes = await Like.find({ post: { $in: postIds } })
      .populate("user", "username fullName profilePicture")
      .lean();

    const likesByPost = new Map();
    for (const like of allLikes) {
      const key = String(like.post);
      if (!likesByPost.has(key)) likesByPost.set(key, []);
      likesByPost.get(key).push(like);
    }

    const postsWithLikes = posts.map((post) => ({
      ...post,
      likes: likesByPost.get(String(post._id)) || [],
    }));

    return res.status(200).json({
      success: true,
      posts: postsWithLikes,
    });
  } catch (error) {
    console.error("Get posts error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getUserPosts = async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }
    const posts = await Post.find({ user: user?._id, isDeleted: false }).sort({
      createdAt: -1,
    });
    res.status(200).json({
      success: true,
      posts,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
