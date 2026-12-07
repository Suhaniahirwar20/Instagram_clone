import mongoose from "mongoose";

const languageOtpSchema = new mongoose.Schema(
  {
    // User requesting a language change
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Language the user wants to apply
    language: {
      type: String,
      enum: ["en", "es", "hi", "pt", "zh", "fr"],
      required: true,
    },

    // OTP delivery method
    deliveryMethod: {
      type: String,
      enum: ["email", "sms"],
      required: true,
    },

    // Mobile number used for SMS verification
    phoneNumber: {
      type: String,
      required: function () {
        return this.deliveryMethod === "sms";
      },
    },

    // Hashed OTP (used only for email verification)
    // SMS OTP is managed securely by Twilio Verify
    otpHash: {
      type: String,
      required: function () {
        return this.deliveryMethod === "email";
      },
    },

    // Current OTP expiry (5 minutes)
    expiresAt: {
      type: Date,
      required: true,
    },

    // Complete verification challenge expiry (10 minutes)
    challengeExpiresAt: {
      type: Date,
      required: true,
    },

    // Incorrect attempts for current OTP
    attempts: {
      type: Number,
      default: 0,
    },

    maxAttempts: {
      type: Number,
      default: 5,
    },

    // Total incorrect attempts across the challenge
    totalAttempts: {
      type: Number,
      default: 0,
    },

    maxTotalAttempts: {
      type: Number,
      default: 10,
    },

    // OTP resend restrictions
    resendCount: {
      type: Number,
      default: 0,
    },

    maxResends: {
      type: Number,
      default: 3,
    },

    // Next allowed resend time
    nextResendAt: {
      type: Date,
      required: true,
    },

    // Prevent OTP reuse
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

// Automatically delete expired challenges
languageOtpSchema.index({ challengeExpiresAt: 1 }, { expireAfterSeconds: 0 });

const LanguageOTP = mongoose.model("LanguageOTP", languageOtpSchema);

export default LanguageOTP;
