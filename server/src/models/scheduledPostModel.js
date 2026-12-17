import mongoose from "mongoose";

const scheduledMediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String },
    type: { type: String, enum: ["image", "video"], required: true },
    width: Number,
    height: Number,
    duration: Number,
  },
  { _id: false }
);

const failureEntrySchema = new mongoose.Schema(
  {
    attempt: { type: Number, required: true },
    error: { type: String, required: true },
    failedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const scheduledPostSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    media: {
      type: [scheduledMediaSchema],
      validate: [(arr) => arr.length > 0, "At least one media is required"],
    },
    caption: {
      type: String,
      maxlength: 2200,
      default: "",
    },
    hashtags: {
      type: [String],
      default: [],
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    taggedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    visibility: {
      type: String,
      enum: ["public", "followers"],
      default: "public",
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["scheduled", "publishing", "published", "cancelled", "failed"],
      default: "scheduled",
      index: true,
    },
    publishedPostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    maxRetries: {
      type: Number,
      default: 3,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: "",
    },
    failureHistory: {
      type: [failureEntrySchema],
      default: [],
    },
    notificationSent: {
      type: Boolean,
      default: false,
    },
    notificationError: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

scheduledPostSchema.index({ status: 1, scheduledAt: 1 });
scheduledPostSchema.index({ user: 1, status: 1, scheduledAt: 1 });

export default mongoose.model("ScheduledPost", scheduledPostSchema);
