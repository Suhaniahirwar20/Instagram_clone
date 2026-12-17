import mongoose from "mongoose";

const storyInteractionSchema = new mongoose.Schema(
  {
    // Parent story
    story: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Story",
      required: true,
      index: true,
    },

    // Individual media slide ID (story.media[i]._id)
    media: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    // User who reacted or replied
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

// Retrieve interactions for an individual slide
storyInteractionSchema.index({
  story: 1,
  media: 1,
  createdAt: -1,
});

// Retrieve interactions made by a particular user
storyInteractionSchema.index({
  user: 1,
  createdAt: -1,
});

// Retrieve reactions and replies separately for a slide
storyInteractionSchema.index({
  story: 1,
  media: 1,
  type: 1,
  createdAt: -1,
});

const StoryInteraction = mongoose.model(
  "StoryInteraction",
  storyInteractionSchema,
);

export default StoryInteraction;
