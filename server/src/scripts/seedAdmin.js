import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Story from "../models/storyModel.js";
import Comment from "../models/commentModel.js";
import Subscription from "../models/SubscriptionModel.js";
import Report from "../models/reportModel.js";
import ScheduledPost from "../models/scheduledPostModel.js";
import AdminAuditLog from "../models/adminAuditLogModel.js";
import { PLANS } from "../config/plans.js";

dotenv.config();

const demoUsers = [
  {
    username: "sofia.chen",
    fullName: "Sofia Chen",
    email: "sofia.chen@example.com",
    profilePicture: "https://i.pravatar.cc/150?img=47",
    isVerified: true,
    isSuspended: false,
    plan: "gold",
  },
  {
    username: "marcus.jpg",
    fullName: "Marcus Johnson",
    email: "marcus@example.com",
    profilePicture: "https://i.pravatar.cc/150?img=12",
    isVerified: false,
    isSuspended: false,
    plan: "silver",
  },
  {
    username: "priya.creates",
    fullName: "Priya Sharma",
    email: "priya@example.com",
    profilePicture: "https://i.pravatar.cc/150?img=44",
    isVerified: true,
    isSuspended: false,
    plan: "free",
  },
  {
    username: "alex.rivera",
    fullName: "Alex Rivera",
    email: "alex@example.com",
    profilePicture: "https://i.pravatar.cc/150?img=11",
    isVerified: false,
    isSuspended: true,
    plan: "bronze",
  },
];

try {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is required");
  await mongoose.connect(process.env.MONGO_URL);

  const adminEmail = "admin@instaplatform.com";
  const password = process.env.ADMIN_SEED_PASSWORD || "Admin@2026!Secure";
  const hashed = await bcrypt.hash(password, 12);

  const admin = await User.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: {
        username: "superadmin",
        fullName: "Platform Administrator",
        email: adminEmail,
        password: hashed,
        role: "ADMIN",
        isSuspended: false,
      },
      $setOnInsert: { language: "en", isVerified: true },
    },
    { upsert: true, new: true, runValidators: true }
  );

  // Ensure admin has a subscription linked too
  const adminSub = await Subscription.findOneAndUpdate(
    { userId: admin._id },
    {
      $setOnInsert: {
        userId: admin._id,
        plan: "gold",
        status: "active",
        postLimit: PLANS?.gold?.postLimit ?? null,
      },
    },
    { upsert: true, new: true }
  );
  if (!admin.subscription) {
    admin.subscription = adminSub._id;
    await admin.save();
  }

  const users = [];
  const demoPasswordHash = await bcrypt.hash("DemoUser@2026", 10);

  for (const record of demoUsers) {
    const { plan, ...userFields } = record;
    const user = await User.findOneAndUpdate(
      { email: record.email },
      {
        $setOnInsert: {
          ...userFields,
          password: demoPasswordHash,
          suspendedAt: record.isSuspended ? new Date() : null,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    const sub = await Subscription.findOneAndUpdate(
      { userId: user._id },
      {
        $setOnInsert: {
          userId: user._id,
          plan,
          status: record.isSuspended ? "cancelled" : "active",
          postLimit: PLANS?.[plan]?.postLimit ?? 1,
        },
      },
      { upsert: true, new: true }
    );

    if (!user.subscription) {
      user.subscription = sub._id;
      await user.save();
    }

    users.push(user);
  }

  const captions = [
    "Golden hour never gets old ✨",
    "A little pause in the middle of everything.",
    "Somewhere between the city and the sea.",
    "Collecting small moments 🌿",
  ];
  const photoIds = [
    "1500530855697-b586d89ba3ee",
    "1470770841072-f978cf4d019e",
    "1507525428034-b723cf961d3e",
    "1518837695005-2083093ee35b",
  ];

  const posts = [];
  for (let i = 0; i < users.length; i++) {
    const mediaUrl = `https://images.unsplash.com/photo-${photoIds[i]}?auto=format&fit=crop&w=1080&q=80`;
    const post = await Post.findOneAndUpdate(
      { user: users[i]._id, caption: captions[i] },
      {
        $setOnInsert: {
          user: users[i]._id,
          caption: captions[i],
          media: [{ url: mediaUrl, type: "image" }],
          visibility: i === 2 ? "followers" : "public",
          likesCount: 120 + i * 87,
          commentsCount: 2,
        },
      },
      { upsert: true, new: true }
    );
    posts.push(post);

    await Story.updateOne(
      { user: users[i]._id, expiresAt: { $gt: new Date() } },
      {
        $setOnInsert: {
          user: users[i]._id,
          media: [{ url: mediaUrl, publicId: `seed-${users[i]._id}`, type: "image" }],
          privacy: i === 1 ? "followers" : "public",
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
        },
      },
      { upsert: true }
    );
  }

  // Seed sample comments
  const sampleComments = [
    { user: users[1]._id, post: posts[0]._id, text: "Love the lighting in this shot!", isReported: false },
    { user: users[2]._id, post: posts[0]._id, text: "Where was this taken?", isReported: false },
    { user: users[3]._id, post: posts[1]._id, text: "Spam link check out my profile now!!!", isReported: true },
  ];

  const seededComments = [];
  for (const c of sampleComments) {
    const comment = await Comment.findOneAndUpdate(
      { user: c.user, post: c.post, text: c.text },
      { $setOnInsert: c },
      { upsert: true, new: true }
    );
    seededComments.push(comment);
  }

  // Seed sample moderation reports
  const sampleReports = [
    {
      reporter: users[0]._id,
      targetType: "comment",
      targetId: String(seededComments[2]._id),
      reason: "Spam or misleading link",
      description: "Promotional spam posted in replies.",
      status: "pending",
    },
    {
      reporter: users[2]._id,
      targetType: "post",
      targetId: String(posts[3]._id),
      reason: "Copyright concern",
      description: "Uncredited reposted photography.",
      status: "reviewed",
      reviewedBy: admin._id,
      resolutionNote: "Under verification with uploader.",
    },
    {
      reporter: users[1]._id,
      targetType: "user",
      targetId: String(users[3]._id),
      reason: "Repeated policy violation",
      description: "Automated comment flooding.",
      status: "resolved",
      reviewedBy: admin._id,
      resolutionNote: "User account suspended.",
    },
  ];

  for (const r of sampleReports) {
    await Report.updateOne(
      { reporter: r.reporter, targetType: r.targetType, targetId: r.targetId },
      { $setOnInsert: r },
      { upsert: true }
    );
  }

  // Seed sample scheduled post
  await ScheduledPost.updateOne(
    { user: users[0]._id, caption: "Weekend sunrise recap coming soon 🌅" },
    {
      $setOnInsert: {
        user: users[0]._id,
        caption: "Weekend sunrise recap coming soon 🌅",
        media: [{ url: `https://images.unsplash.com/photo-${photoIds[0]}?auto=format&fit=crop&w=1080&q=80`, type: "image" }],
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: "scheduled",
      },
    },
    { upsert: true }
  );

  // Seed initial audit log entry if none exists
  const existingLogs = await AdminAuditLog.countDocuments();
  if (existingLogs === 0) {
    await AdminAuditLog.create({
      adminId: admin._id,
      action: "UPDATE",
      entity: "User",
      targetId: String(users[3]._id),
      before: { isSuspended: false },
      after: { isSuspended: true },
    });
  }

  console.log(`Admin seed complete for ${admin.email} (password: ${password}). All dashboard entities seeded.`);
} catch (error) {
  console.error("Admin seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}