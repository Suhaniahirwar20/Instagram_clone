
import mongoose from "mongoose";

const otpSchema = new mongoose.Schema(
  {
    // User who is trying to log in
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Hashed OTP (never store the actual OTP)
    otpHash: {
      type: String,
      required: true,
    },

    // Expiration time of the current OTP (5 minutes)
    expiresAt: {
      type: Date,
      required: true,
    },

    // Expiration time of the entire login challenge (10 minutes)
    challengeExpiresAt: {
      type: Date,
      required: true,
    },

    // Incorrect attempts for the current OTP
    attempts: {
      type: Number,
      default: 0,
    },

    // Maximum incorrect attempts for one OTP
    maxAttempts: {
      type: Number,
      default: 5,
    },

    // Total incorrect attempts across the entire challenge
    totalAttempts: {
      type: Number,
      default: 0,
    },

    // Maximum incorrect attempts across the entire challenge
    maxTotalAttempts: {
      type: Number,
      default: 10,
    },

    // Number of times a new OTP has been requested
    resendCount: {
      type: Number,
      default: 0,
    },

    // Maximum OTP resends allowed
    maxResends: {
      type: Number,
      default: 3,
    },

    // Time when the next resend is allowed
    nextResendAt: {
      type: Date,
      required: true,
    },

    // Prevent reuse after successful verification
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Automatically delete expired login challenges
otpSchema.index(
  { challengeExpiresAt: 1 },
  { expireAfterSeconds: 0 }
);

const Otp = mongoose.model("Otp", otpSchema);

export default Otp;
