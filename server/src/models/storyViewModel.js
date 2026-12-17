import mongoose from "mongoose";

const storyViewSchema = new mongoose.Schema(
  {
    // Parent story
    story: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Story",
      required: true,
    },

    // Individual media slide ID (story.media[i]._id)
    media: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    // User who viewed this slide
    viewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Total number of times this user viewed this slide
    viewCount: {
      type: Number,
      default: 1,
      min: 1,
    },

    // Total seconds watched during the latest view
    watchDuration: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Overall viewing progress for this individual slide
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

    viewedAt: {
      type: Date,
      default: Date.now,
    },

    lastViewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

// One unique view record per user per individual slide
storyViewSchema.index({ story: 1, media: 1, viewer: 1 }, { unique: true });

// Fast per-slide viewer pagination and timeline queries
storyViewSchema.index({ media: 1, viewedAt: -1 });

// Fast story-level analytics queries
storyViewSchema.index({ story: 1, viewedAt: -1 });

// Fast viewer history queries
storyViewSchema.index({ viewer: 1, viewedAt: -1 });

const StoryView = mongoose.model("StoryView", storyViewSchema);

export default StoryView;
