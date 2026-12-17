import mongoose from "mongoose";
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["USER", "ADMIN"],
      default: "USER",
      index: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    website: { type: String, default: "" },
    bio: {
      type: String,
      default: "",
      maxlength: 150,
      trim: true,
    },

    phoneNumber: {
      type: String,
      default: "",
      trim: true,
    },

    phoneNumberVerified: {
      type: Boolean,
      default: false,
    },
    language: {
      type: String,
      enum: ["en", "es", "hi", "pt", "zh", "fr"],
      default: "en",
    },
    profilePicture: { type: String, default: "" },
    accountType: {
      type: String,
      default: "public",
      enum: ["private", "public"],
    },
    gender: {
      type: String,
      default: "other",
      enum: ["male", "female", "other"],
    },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    PostCount: { type: Number, default: 0 },
    isVerified: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false, index: true },
    suspendedAt: { type: Date, default: null },
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
    },
    refreshToken: {
      type: String,
      default: "",
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.model("User", userSchema);
