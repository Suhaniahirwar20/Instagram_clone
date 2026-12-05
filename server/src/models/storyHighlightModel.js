import mongoose from "mongoose";

const storyHighlightSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },

    coverImage: {
      type: String,
      default: "",
    },

    stories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Story",
      },
    ],
  },
  {
    timestamps: true,
  },
);

// Retrieve a user's highlights efficiently
storyHighlightSchema.index({ user: 1, createdAt: -1 });

const StoryHighlight = mongoose.model(
  "StoryHighlight",
  storyHighlightSchema,
);

export default StoryHighlight;
