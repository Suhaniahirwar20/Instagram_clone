import mongoose from "mongoose";

const storyInteractionSchema = new mongoose.Schema(
  {
    story: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Story",
      required: true,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["reaction", "reply"],
      required: true,
    },

    // Used for emoji reactions
    reaction: {
      type: String,
      default: "",
    },

    // Used for text replies
    message: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  },
);

// Efficiently retrieve story interactions
storyInteractionSchema.index({ story: 1, createdAt: -1 });

// Retrieve interactions made by a particular user
storyInteractionSchema.index({ user: 1, createdAt: -1 });

const StoryInteraction = mongoose.model(
  "StoryInteraction",
  storyInteractionSchema,
);

export default StoryInteraction;
