import mongoose from "mongoose";

const closeFriendSchema = new mongoose.Schema(
  {
    // User who creates and manages the Close Friends list
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // User added to the Close Friends list
    closeFriend: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Prevent adding the same person more than once
closeFriendSchema.index(
  { user: 1, closeFriend: 1 },
  { unique: true },
);

// Quickly retrieve a user's Close Friends list
closeFriendSchema.index({ user: 1, createdAt: -1 });

const CloseFriend = mongoose.model("CloseFriend", closeFriendSchema);

export default CloseFriend;
