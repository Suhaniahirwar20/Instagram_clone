import mongoose from "mongoose";

const loginHistorySchema = new mongoose.Schema(
  {
    // Account associated with this login attempt
    // Nullable because failed login may use an unknown email
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Browser used to attempt login
    browser: {
      type: String,
      default: "Unknown",
    },

    // Operating system of the device
    operatingSystem: {
      type: String,
      default: "Unknown",
    },

    // Device category
    deviceType: {
      type: String,
      enum: ["Desktop", "Laptop", "Mobile", "Unknown"],
      default: "Unknown",
    },

    // IP address of the login attempt
    ipAddress: {
      type: String,
      default: "Unknown",
    },

    // Login outcome
    status: {
      type: String,
      enum: ["Success", "Failed"],
      required: true,
    },

    // Reason for failure, if applicable
    failureReason: {
      type: String,
      default: null,
    },

    // Date and time of login attempt
    loginAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

// Quickly retrieve a user's login history, newest first
loginHistorySchema.index({ userId: 1, loginAt: -1 });

const LoginHistory = mongoose.model("LoginHistory", loginHistorySchema);

export default LoginHistory;
