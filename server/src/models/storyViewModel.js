import mongoose from "mongoose";

const storyViewSchema = new mongoose.Schema(
  {
    story: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Story",
      required: true,
    },

    viewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    viewedAt: {
      type: Date,
      default: Date.now,
    },
    viewCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    lastViewedAt: {
      type: Date,
      default: Date.now,
    },

    // Track how much of the story the viewer watched
    completionPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    completed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// One view record per user per story
storyViewSchema.index({ story: 1, viewer: 1 }, { unique: true });

// Fast analytics queries
storyViewSchema.index({ story: 1, viewedAt: -1 });
storyViewSchema.index({ viewer: 1, viewedAt: -1 });

const StoryView = mongoose.model("StoryView", storyViewSchema);

export default StoryView;
