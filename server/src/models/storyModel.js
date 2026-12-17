import mongoose from "mongoose";

// ========================================
// INDIVIDUAL STORY MEDIA SLIDE
// ========================================
const storyMediaSchema = new mongoose.Schema({
  // Mongoose automatically generates an _id for each slide.
  // This _id will be used as mediaId for per-slide analytics.
  url: {
    type: String,
    required: true,
    trim: true,
  },

  publicId: {
    type: String,
    required: true,
  },

  type: {
    type: String,
    enum: ["image", "video"],
    required: true,
  },

  width: {
    type: Number,
  },

  height: {
    type: Number,
  },

  duration: {
    type: Number,
    default: 5,
  },

  // Individual analytics for this media slide
  stats: {
    totalViews: {
      type: Number,
      default: 0,
    },

    uniqueViewers: {
      type: Number,
      default: 0,
    },

    completedCount: {
      type: Number,
      default: 0,
    },

    reactionsCount: {
      type: Number,
      default: 0,
    },

    repliesCount: {
      type: Number,
      default: 0,
    },
  },
});

// ========================================
// STORY
// ========================================
const storySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    media: {
      type: [storyMediaSchema],
      required: true,
      validate: [
        (arr) => arr.length >= 1 && arr.length <= 10,
        "A story must contain between 1 and 10 media files.",
      ],
    },

    privacy: {
      type: String,
      enum: ["public", "followers", "closeFriends"],
      default: "public",
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    isArchived: {
      type: Boolean,
      default: false,
    },

    archivedAt: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// ========================================
// INDEXES
// ========================================

// Retrieve a user's stories efficiently
storySchema.index({
  user: 1,
  createdAt: -1,
});

// Find active and expired stories efficiently
storySchema.index({
  expiresAt: 1,
  isArchived: 1,
  isDeleted: 1,
});

const Story = mongoose.model("Story", storySchema);

export default Story;
