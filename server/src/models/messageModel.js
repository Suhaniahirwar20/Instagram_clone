import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      trim: true,
      default: "",
    },

    media: {
      url: {
        type: String,
        default: "",
      },
      publicId: { type: String, default: "" },
      type: { type: String, enum: ["image", "video"] },
    },
    storyReaction: {
      story: { type: mongoose.Schema.Types.ObjectId, ref: "Story" },
      media: { type: mongoose.Schema.Types.ObjectId },
      previewUrl: { type: String, default: "" },
      reaction: { type: String, default: "" },
    },
    isSeen: {
      type: Boolean,
      default: false,
    },

    seenAt: {
      type: Date,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  },
);

messageSchema.index({
  conversation: 1,
  createdAt: -1,
});

export default mongoose.model("Message", messageSchema);
