import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Story from "../models/storyModel.js";
import Comment from "../models/commentModel.js";
import Subscription from "../models/SubscriptionModel.js";
import Report from "../models/reportModel.js";
import ScheduledPost from "../models/scheduledPostModel.js";
import Session from "../models/sessionModel.js";
import AdminAuditLog from "../models/adminAuditLogModel.js";
import { PLANS } from "../config/plans.js";

const escapeRegex = (val) =>
  String(val || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildDateFilter = (startDate, endDate, field = "createdAt") => {
  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) range.$gte = start;
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length ? { [field]: range } : {};
};

const parsePagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(query.limit, 10) || 10),
  );
  return { page, limit, skip: (page - 1) * limit };
};

const buildSort = (query, allowedFields, defaultField = "createdAt") => {
  const sortKey = allowedFields.includes(query.sort)
    ? query.sort
    : defaultField;
  const direction = query.direction === "asc" ? 1 : -1;
  return { [sortKey]: direction };
};

export async function writeAdminAudit({
  adminId,
  action,
  entity,
  targetId,
  before = null,
  after = null,
}) {
  if (!mongoose.isValidObjectId(adminId)) {
    throw new Error("Invalid administrator id for audit record");
  }
  return AdminAuditLog.create({
    adminId,
    action,
    entity,
    targetId: String(targetId),
    before,
    after,
  });
}

// ========================================
// OVERVIEW & ANALYTICS
// ========================================
export const getOverview = async (_req, res, next) => {
  try {
    const since = new Date(Date.now() - 30 * 86400000);
    const [
      users,
      activeUsers,
      posts,
      stories,
      subscriptions,
      activeSubscriptions,
      pendingReports,
      totalReports,
      engagementAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({
        updatedAt: { $gte: since },
        isSuspended: { $ne: true },
      }),
      Post.countDocuments({ isDeleted: false }),
      Story.countDocuments({
        isDeleted: false,
        expiresAt: { $gt: new Date() },
      }),
      Subscription.countDocuments(),
      Subscription.countDocuments({ status: "active", plan: { $ne: "free" } }),
      Report.countDocuments({ status: "pending" }),
      Report.countDocuments(),
      Post.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: null,
            totalLikes: { $sum: "$likesCount" },
            totalComments: { $sum: "$commentsCount" },
          },
        },
      ]),
    ]);

    const totalLikes = engagementAgg[0]?.totalLikes || 0;
    const totalComments = engagementAgg[0]?.totalComments || 0;
    const totalInteractions = totalLikes + totalComments;
    const avgInteractionsPerPost =
      posts > 0 ? Number((totalInteractions / posts).toFixed(1)) : 0;

    res.json({
      success: true,
      data: {
        users,
        activeUsers,
        posts,
        stories,
        subscriptions,
        activeSubscriptions,
        reports: pendingReports,
        totalReports,
        totalInteractions,
        engagementRate: avgInteractionsPerPost,
        updatedAt: new Date(),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// USERS CRUD + ADVANCED FILTERS
// ========================================
export const getUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ username: rx }, { email: rx }, { fullName: rx }];
    }
    if (req.query.status === "suspended") filter.isSuspended = true;
    if (req.query.status === "active") filter.isSuspended = { $ne: true };
    if (req.query.verified === "true") filter.isVerified = true;
    if (req.query.verified === "false") filter.isVerified = false;
    if (req.query.role && ["USER", "ADMIN"].includes(req.query.role)) {
      filter.role = req.query.role;
    }

    // Activity status filter (active vs inactive in last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    if (req.query.activity === "active_30d") {
      filter.updatedAt = { ...(filter.updatedAt || {}), $gte: thirtyDaysAgo };
    } else if (req.query.activity === "inactive_30d") {
      filter.updatedAt = { ...(filter.updatedAt || {}), $lt: thirtyDaysAgo };
    }

    // Filter by subscription plan
    if (
      req.query.plan &&
      ["free", "bronze", "silver", "gold"].includes(req.query.plan)
    ) {
      const matchingSubs = await Subscription.find({ plan: req.query.plan })
        .select("userId")
        .lean();
      const userIds = matchingSubs.map((s) => s.userId);
      filter._id = { $in: userIds };
    }

    const sort = buildSort(req.query, [
      "createdAt",
      "updatedAt",
      "username",
      "email",
      "fullName",
    ]);

    const [rows, total] = await Promise.all([
      User.find(filter)
        .select(
          "username fullName email profilePicture isVerified isSuspended role language subscription createdAt updatedAt",
        )
        .populate("subscription", "plan status postLimit postsUsed")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const {
      username,
      fullName,
      email,
      password,
      role = "USER",
      isVerified = false,
      plan = "free",
    } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Username, email, and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "User with this email or username already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = await User.create({
      username: normalizedUsername,
      fullName: fullName?.trim() || username.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: ["USER", "ADMIN"].includes(role) ? role : "USER",
      isVerified: Boolean(isVerified),
    });

    // Ensure a default subscription exists and link it to the user
    const validPlan = PLANS[plan] ? plan : "free";
    const sub = await Subscription.create({
      userId: created._id,
      plan: validPlan,
      status: "active",
      postLimit: PLANS[validPlan]?.postLimit ?? 1,
    });
    created.subscription = sub._id;
    await created.save();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "CREATE",
      entity: "User",
      targetId: created._id,
      after: {
        username: created.username,
        email: created.email,
        role: created.role,
        isVerified: created.isVerified,
        plan: validPlan,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        _id: created._id,
        username: created.username,
        fullName: created.fullName,
        email: created.email,
        role: created.role,
        isVerified: created.isVerified,
        isSuspended: created.isSuspended,
        subscription: sub,
        createdAt: created.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid user ID" });
    }

    const user = await User.findById(id).select(
      "username fullName email isVerified isSuspended role",
    );
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });

    const before = user.toObject();
    const updates = {};

    if (req.body.fullName !== undefined)
      updates.fullName = String(req.body.fullName).trim();
    if (req.body.isVerified !== undefined)
      updates.isVerified = Boolean(req.body.isVerified);
    if (req.body.isSuspended !== undefined) {
      const suspend = Boolean(req.body.isSuspended);
      if (suspend && String(id) === String(req.user._id)) {
        return res.status(400).json({
          success: false,
          message: "Cannot suspend your own administrator account",
        });
      }
      updates.isSuspended = suspend;
      updates.suspendedAt = suspend ? new Date() : null;

      // Immediately revoke active sessions if user is suspended
      if (suspend) {
        await Session.updateMany(
          { userId: id, isRevoked: false },
          { $set: { isRevoked: true } },
        );
      }
    }
    if (
      req.body.role &&
      ["USER", "ADMIN"].includes(req.body.role) &&
      String(id) !== String(req.user._id)
    ) {
      updates.role = req.body.role;
    }

    const updated = await User.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true },
    )
      .select(
        "username fullName email profilePicture isVerified isSuspended role subscription createdAt",
      )
      .populate("subscription", "plan status")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "User",
      targetId: id,
      before: {
        fullName: before.fullName,
        isVerified: before.isVerified,
        isSuspended: before.isSuspended,
        role: before.role,
      },
      after: updates,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid user ID" });
    }
    if (String(id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete your own administrator account",
      });
    }

    const user = await User.findByIdAndDelete(id)
      .select("username email role")
      .lean();
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });

    // Cascade cleanup so orphaned records don't crash populated queries
    await Promise.all([
      Session.deleteMany({ userId: id }),
      Subscription.deleteMany({ userId: id }),
      Post.updateMany({ user: id }, { $set: { isDeleted: true } }),
      Story.updateMany({ user: id }, { $set: { isDeleted: true } }),
      Comment.updateMany({ user: id }, { $set: { isDeleted: true } }),
    ]);

    await writeAdminAudit({
      adminId: req.user._id,
      action: "DELETE",
      entity: "User",
      targetId: id,
      before: user,
    });

    res.json({
      success: true,
      message: "User and associated sessions/subscriptions removed",
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// POSTS MANAGEMENT
// ========================================
export const getPosts = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) filter.caption = new RegExp(escapeRegex(q), "i");
    if (
      req.query.visibility &&
      ["public", "followers", "private"].includes(req.query.visibility)
    ) {
      filter.visibility = req.query.visibility;
    }
    if (req.query.status === "deleted") filter.isDeleted = true;
    else if (req.query.status === "active") filter.isDeleted = false;

    const sort = buildSort(req.query, [
      "createdAt",
      "likesCount",
      "commentsCount",
    ]);

    const [rows, total] = await Promise.all([
      Post.find(filter)
        .populate("user", "username fullName profilePicture isVerified")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const updatePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid post ID" });
    }
    const post = await Post.findById(id);
    if (!post)
      return res
        .status(404)
        .json({ success: false, message: "Post not found" });

    const before = {
      visibility: post.visibility,
      isDeleted: post.isDeleted,
      caption: post.caption,
    };
    const updates = {};
    if (
      req.body.visibility &&
      ["public", "followers", "private"].includes(req.body.visibility)
    ) {
      updates.visibility = req.body.visibility;
    }
    if (req.body.isDeleted !== undefined)
      updates.isDeleted = Boolean(req.body.isDeleted);
    if (req.body.caption !== undefined)
      updates.caption = String(req.body.caption);

    const updated = await Post.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    )
      .populate("user", "username fullName profilePicture")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "Post",
      targetId: id,
      before,
      after: updates,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid post ID" });
    }
    const post = await Post.findByIdAndUpdate(
      id,
      { $set: { isDeleted: true } },
      { new: true },
    ).lean();
    if (!post)
      return res
        .status(404)
        .json({ success: false, message: "Post not found" });

    await writeAdminAudit({
      adminId: req.user._id,
      action: "DELETE",
      entity: "Post",
      targetId: id,
      before: { isDeleted: false },
      after: { isDeleted: true },
    });

    res.json({ success: true, message: "Post removed" });
  } catch (error) {
    next(error);
  }
};

// ========================================
// STORIES MANAGEMENT
// ========================================
export const getStories = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      const matchingUsers = await User.find({
        $or: [{ username: rx }, { fullName: rx }],
      })
        .select("_id")
        .lean();
      filter.user = { $in: matchingUsers.map((u) => u._id) };
    }
    if (
      req.query.privacy &&
      ["public", "followers", "closeFriends"].includes(req.query.privacy)
    ) {
      filter.privacy = req.query.privacy;
    }
    if (req.query.status === "active") {
      filter.isDeleted = false;
      filter.expiresAt = { $gt: new Date() };
    } else if (req.query.status === "expired") {
      filter.isDeleted = false;
      filter.expiresAt = { $lte: new Date() };
    } else if (req.query.status === "deleted") {
      filter.isDeleted = true;
    }

    const sort = buildSort(req.query, ["createdAt", "expiresAt"]);

    const [rows, total] = await Promise.all([
      Story.find(filter)
        .populate("user", "username fullName profilePicture")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Story.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const updateStory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid story ID" });
    }
    const story = await Story.findById(id);
    if (!story)
      return res
        .status(404)
        .json({ success: false, message: "Story not found" });

    const before = { privacy: story.privacy, isDeleted: story.isDeleted };
    const updates = {};
    if (
      req.body.privacy &&
      ["public", "followers", "closeFriends"].includes(req.body.privacy)
    ) {
      updates.privacy = req.body.privacy;
    }
    if (req.body.isDeleted !== undefined)
      updates.isDeleted = Boolean(req.body.isDeleted);

    const updated = await Story.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    )
      .populate("user", "username fullName profilePicture")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "Story",
      targetId: id,
      before,
      after: updates,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteStory = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid story ID" });
    }
    const story = await Story.findByIdAndUpdate(
      id,
      { $set: { isDeleted: true } },
      { new: true },
    ).lean();
    if (!story)
      return res
        .status(404)
        .json({ success: false, message: "Story not found" });

    await writeAdminAudit({
      adminId: req.user._id,
      action: "DELETE",
      entity: "Story",
      targetId: id,
      before: { isDeleted: false },
      after: { isDeleted: true },
    });

    res.json({ success: true, message: "Story removed" });
  } catch (error) {
    next(error);
  }
};

// ========================================
// COMMENTS MANAGEMENT
// ========================================
export const getComments = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) filter.text = new RegExp(escapeRegex(q), "i");
    if (req.query.status === "reported") filter.isReported = true;
    if (req.query.status === "deleted") filter.isDeleted = true;
    if (req.query.status === "visible") {
      filter.isDeleted = false;
      filter.isReported = false;
    }

    const sort = buildSort(req.query, ["createdAt"]);

    const [rows, total] = await Promise.all([
      Comment.find(filter)
        .populate("user", "username fullName profilePicture")
        .populate("post", "caption")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Comment.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const updateComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid comment ID" });
    }
    const comment = await Comment.findById(id);
    if (!comment)
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });

    const before = {
      text: comment.text,
      isDeleted: comment.isDeleted,
      isReported: comment.isReported,
    };
    const updates = {};
    if (req.body.text !== undefined)
      updates.text = String(req.body.text).trim();
    if (req.body.isDeleted !== undefined)
      updates.isDeleted = Boolean(req.body.isDeleted);
    if (req.body.isReported !== undefined)
      updates.isReported = Boolean(req.body.isReported);

    const updated = await Comment.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    )
      .populate("user", "username fullName profilePicture")
      .populate("post", "caption")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "Comment",
      targetId: id,
      before,
      after: updates,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid comment ID" });
    }
    const comment = await Comment.findByIdAndUpdate(
      id,
      { $set: { isDeleted: true } },
      { new: true },
    ).lean();
    if (!comment)
      return res
        .status(404)
        .json({ success: false, message: "Comment not found" });

    await writeAdminAudit({
      adminId: req.user._id,
      action: "DELETE",
      entity: "Comment",
      targetId: id,
      before: { isDeleted: false },
      after: { isDeleted: true },
    });

    res.json({ success: true, message: "Comment removed" });
  } catch (error) {
    next(error);
  }
};

// ========================================
// SUBSCRIPTIONS MANAGEMENT
// ========================================
export const getSubscriptions = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      const matchingUsers = await User.find({
        $or: [{ username: rx }, { email: rx }, { fullName: rx }],
      })
        .select("_id")
        .lean();
      filter.userId = { $in: matchingUsers.map((u) => u._id) };
    }
    if (
      req.query.plan &&
      ["free", "bronze", "silver", "gold"].includes(req.query.plan)
    ) {
      filter.plan = req.query.plan;
    }
    if (
      req.query.status &&
      ["active", "cancelled", "expired", "pending"].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }

    const sort = buildSort(req.query, ["createdAt", "postsUsed", "plan"]);

    const [rows, total] = await Promise.all([
      Subscription.find(filter)
        .populate("userId", "username fullName email profilePicture")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Subscription.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const createOrAssignSubscription = async (req, res, next) => {
  try {
    const { userId, plan = "free", status = "active" } = req.body;
    if (!mongoose.isValidObjectId(userId)) {
      return res
        .status(400)
        .json({ success: false, message: "Valid userId is required" });
    }
    if (!PLANS[plan]) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid subscription plan" });
    }

    const user = await User.findById(userId);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });

    const sub = await Subscription.findOneAndUpdate(
      { userId },
      {
        $set: {
          plan,
          status: ["active", "cancelled", "expired", "pending"].includes(status)
            ? status
            : "active",
          postLimit: PLANS[plan].postLimit,
        },
      },
      { upsert: true, new: true, runValidators: true },
    ).populate("userId", "username fullName email");

    if (!user.subscription) {
      user.subscription = sub._id;
      await user.save();
    }

    await writeAdminAudit({
      adminId: req.user._id,
      action: "CREATE",
      entity: "Subscription",
      targetId: sub._id,
      after: { userId, plan: sub.plan, status: sub.status },
    });

    res.status(201).json({ success: true, data: sub });
  } catch (error) {
    next(error);
  }
};

export const updateSubscription = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid subscription ID" });
    }
    const sub = await Subscription.findById(id);
    if (!sub)
      return res
        .status(404)
        .json({ success: false, message: "Subscription not found" });

    const before = {
      plan: sub.plan,
      status: sub.status,
      postLimit: sub.postLimit,
    };
    const updates = {};
    if (req.body.plan && PLANS[req.body.plan]) {
      updates.plan = req.body.plan;
      updates.postLimit = PLANS[req.body.plan].postLimit;
    }
    if (
      req.body.status &&
      ["active", "cancelled", "expired", "pending"].includes(req.body.status)
    ) {
      updates.status = req.body.status;
    }

    const updated = await Subscription.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    )
      .populate("userId", "username fullName email")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "Subscription",
      targetId: id,
      before,
      after: updates,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// ========================================
// REPORTS MANAGEMENT
// ========================================
export const getReports = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { reason: rx },
        { description: rx },
        { targetType: rx },
        { resolutionNote: rx },
      ];
    }
    if (
      req.query.status &&
      ["pending", "reviewed", "resolved", "dismissed"].includes(
        req.query.status,
      )
    ) {
      filter.status = req.query.status;
    }
    if (
      req.query.targetType &&
      ["post", "story", "comment", "user"].includes(req.query.targetType)
    ) {
      filter.targetType = req.query.targetType;
    }

    const sort = buildSort(req.query, ["createdAt", "status", "targetType"]);

    const [rows, total] = await Promise.all([
      Report.find(filter)
        .populate("reporter", "username fullName email")
        .populate("reviewedBy", "username email")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Report.countDocuments(filter),
    ]);

    // Batch-fetch referenced Post / Story / Comment / User records for preview
    const idsByType = { post: [], story: [], comment: [], user: [] };
    for (const r of rows) {
      if (idsByType[r.targetType] && mongoose.isValidObjectId(r.targetId)) {
        idsByType[r.targetType].push(r.targetId);
      }
    }

    const [posts, stories, comments, users] = await Promise.all([
      idsByType.post.length
        ? Post.find({ _id: { $in: idsByType.post } })
            .populate("user", "username fullName profilePicture")
            .lean()
        : [],
      idsByType.story.length
        ? Story.find({ _id: { $in: idsByType.story } })
            .populate("user", "username fullName profilePicture")
            .lean()
        : [],
      idsByType.comment.length
        ? Comment.find({ _id: { $in: idsByType.comment } })
            .populate("user", "username fullName profilePicture")
            .populate({
              path: "post",
              select: "_id caption user",
              populate: { path: "user", select: "username" },
            })
            .lean()
        : [],
      idsByType.user.length
        ? User.find({ _id: { $in: idsByType.user } })
            .select(
              "username fullName email bio profilePicture isSuspended isVerified",
            )
            .lean()
        : [],
    ]);

    const targetMap = new Map();
    for (const item of [...posts, ...stories, ...comments, ...users]) {
      targetMap.set(String(item._id), item);
    }

    const enrichedRows = rows.map((r) => ({
      ...r,
      target: targetMap.get(String(r.targetId)) || null,
    }));

    res.json({
      success: true,
      data: enrichedRows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid report ID" });
    }
    const report = await Report.findById(id);
    if (!report)
      return res
        .status(404)
        .json({ success: false, message: "Report not found" });

    const before = {
      status: report.status,
      resolutionNote: report.resolutionNote,
    };
    const updates = { reviewedBy: req.user._id };
    if (
      req.body.status &&
      ["pending", "reviewed", "resolved", "dismissed"].includes(req.body.status)
    ) {
      updates.status = req.body.status;
    }
    if (req.body.resolutionNote !== undefined) {
      updates.resolutionNote = String(req.body.resolutionNote).trim();
    }

    if (req.body.hideTarget && mongoose.isValidObjectId(report.targetId)) {
      if (report.targetType === "post") {
        await Post.findByIdAndUpdate(report.targetId, {
          $set: { isDeleted: true },
        });
      } else if (report.targetType === "story") {
        await Story.findByIdAndUpdate(report.targetId, {
          $set: { isDeleted: true },
        });
      } else if (report.targetType === "comment") {
        await Comment.findByIdAndUpdate(report.targetId, {
          $set: { isDeleted: true },
        });
      } else if (
        report.targetType === "user" &&
        String(report.targetId) !== String(req.user._id)
      ) {
        await User.findByIdAndUpdate(report.targetId, {
          $set: { isSuspended: true, suspendedAt: new Date() },
        });
        await Session.updateMany(
          { userId: report.targetId, isRevoked: false },
          { $set: { isRevoked: true } },
        );
      }
    }

    const updated = await Report.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true },
    )
      .populate("reporter", "username fullName")
      .populate("reviewedBy", "username email")
      .lean();

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "Report",
      targetId: id,
      before,
      after: { ...updates, hideTarget: Boolean(req.body.hideTarget) },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid report ID" });
    }
    const deleted = await Report.findByIdAndDelete(id).lean();
    if (!deleted)
      return res
        .status(404)
        .json({ success: false, message: "Report not found" });

    await writeAdminAudit({
      adminId: req.user._id,
      action: "DELETE",
      entity: "Report",
      targetId: id,
      before: deleted,
    });

    res.json({ success: true, message: "Report deleted" });
  } catch (error) {
    next(error);
  }
};

// ========================================
// SCHEDULED POSTS MANAGEMENT
// ========================================
export const getScheduledPosts = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate, "scheduledAt"),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      const matchingUsers = await User.find({
        $or: [{ username: rx }, { fullName: rx }, { email: rx }],
      })
        .select("_id")
        .lean();

      filter.$or = [
        { caption: rx },
        { location: rx },
        { lastError: rx },
        { user: { $in: matchingUsers.map((u) => u._id) } },
      ];
    }

    if (
      req.query.status &&
      ["scheduled", "publishing", "published", "cancelled", "failed"].includes(
        req.query.status,
      )
    ) {
      filter.status = req.query.status;
    }

    const sort = buildSort(
      req.query,
      ["scheduledAt", "createdAt", "publishedAt"],
      "scheduledAt",
    );

    const [rows, total, statusCountsAgg] = await Promise.all([
      ScheduledPost.find(filter)
        .populate("user", "username fullName email profilePicture")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      ScheduledPost.countDocuments(filter),
      ScheduledPost.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const statusCounts = statusCountsAgg.reduce(
      (acc, cur) => ({ ...acc, [cur._id]: cur.count }),
      { scheduled: 0, published: 0, cancelled: 0, failed: 0 },
    );

    res.json({
      success: true,
      data: rows,
      statusCounts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const cancelScheduledPost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid scheduled post ID" });
    }
    const updated = await ScheduledPost.findOneAndUpdate(
      { _id: id, status: "scheduled" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { new: true },
    ).lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Scheduled post not found or no longer pending",
      });
    }

    await writeAdminAudit({
      adminId: req.user._id,
      action: "UPDATE",
      entity: "ScheduledPost",
      targetId: id,
      before: { status: "scheduled" },
      after: { status: "cancelled" },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// ========================================
// AUDIT LOGS
// ========================================
export const getAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const q = String(req.query.q || "").trim();
    const filter = {
      ...buildDateFilter(req.query.startDate, req.query.endDate),
    };

    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ action: rx }, { entity: rx }, { targetId: rx }];
    }
    if (
      req.query.action &&
      ["CREATE", "UPDATE", "DELETE"].includes(req.query.action)
    ) {
      filter.action = req.query.action;
    }
    if (req.query.entity) {
      filter.entity = req.query.entity;
    }

    const sort = buildSort(req.query, ["createdAt", "action", "entity"]);

    const [data, total] = await Promise.all([
      AdminAuditLog.find(filter)
        .populate("adminId", "username email")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      AdminAuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (error) {
    next(error);
  }
};
