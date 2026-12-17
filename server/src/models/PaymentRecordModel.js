import mongoose from "mongoose";

const paymentAttemptSchema = new mongoose.Schema(
  {
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["created", "captured", "failed"],
      default: "created",
    },
    failureReason: {
      type: String,
      default: null,
    },
    eventSource: {
      type: String,
      enum: ["checkout_verify", "webhook", "client_failure"],
      default: "webhook",
    },
    attemptedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const paymentRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
    },
    plan: {
      type: String,
      enum: ["free", "bronze", "silver", "gold"],
      required: true,
    },
    amountInPaise: {
      type: Number,
      required: true,
    },
    amountPaid: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "INR",
    },
    razorpayOrderId: {
      type: String,
      default: null,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    razorpaySubscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    razorpaySignature: {
      type: String,
      default: null,
    },
    invoiceId: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["created", "captured", "failed", "refunded"],
      default: "created",
      index: true,
    },
    eventSource: {
      type: String,
      enum: ["order_init", "checkout_verify", "webhook", "client_failure"],
      default: "order_init",
    },
    failureReason: {
      type: String,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    paymentAttempts: {
      type: [paymentAttemptSchema],
      default: [],
    },
  },
  { timestamps: true },
);

// One Razorpay order must map to only one payment record.
paymentRecordSchema.index(
  { razorpayOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayOrderId: { $type: "string" },
    },
  },
);

// One Razorpay payment must map to only one payment record.
paymentRecordSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: "string" },
    },
  },
);

// Every payment record must have a unique invoice ID.
paymentRecordSchema.index({ invoiceId: 1 }, { unique: true });

export default mongoose.model("PaymentRecord", paymentRecordSchema);
