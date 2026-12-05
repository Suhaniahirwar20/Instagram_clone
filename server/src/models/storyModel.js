import mongoose from "mongoose";

// Media stored in a single story
const storyMediaSchema = new mongoose.Schema(
  {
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

    width: Number,
    height: Number,
    duration: Number,
  },
  {
    _id: false,
  },
);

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

// Retrieve a user's stories efficiently
storySchema.index({ user: 1, createdAt: -1 });

// Find active and expired stories efficiently
storySchema.index({ expiresAt: 1, isArchived: 1, isDeleted: 1 });

const Story = mongoose.model("Story", storySchema);

export default Story;
